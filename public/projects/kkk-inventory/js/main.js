// import axios from 'axios';
const TURN_ON = 1;
const TURN_OFF = 0;
const EDIT_STATE = 1;
const NEW_STATE = 0;
const READ_STATE = 3;

$('.datepicker').datepicker({
    autoclose: true,
    cursor: 'pointer'
});

function toast(type, message, title) {
    toastr.options = {
        "closeButton": true,
        "debug": true,
        "newestOnTop": false,
        "progressBar": true,
        "positionClass": "toast-bottom-right",
        "preventDuplicates": false,
        "onclick": null,
        "showDuration": "300",
        "hideDuration": "1000",
        "timeOut": "5000",
        "extendedTimeOut": "1000",
        "showEasing": "swing",
        "hideEasing": "linear",
        "showMethod": "fadeIn",
        "hideMethod": "fadeOut"
    }
    toastr[type](message, title);
}

function clean_validation() {
    $('.has-error').removeClass('has-error');
    $('span.validation-error').text('');
}

function spinner(toggle, selector) {
    var spinner = $(selector);
    if (toggle == TURN_ON) {
        spinner.removeClass('hide').addClass('fa-spin').closest('button').prop('disabled', true);
    } else {
        spinner.addClass('hide').removeClass('fa-spin').closest('button').prop('disabled', false);
    }
}

function getPages(url, selector) {
    axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';
    axios.post(url)
        .then((response) => {
            selector.html(response.data);
        })
        .catch((error) => {
            alert('Pages could not be loaded.');
        });
}

$(document).on('click', '.pagination a', function (e) {
    e.preventDefault();
    var url = $(this).attr('href');
    getPages(url, $('.pagination-section'));
});

function state(status) {
    if (status == EDIT_STATE) {
        $('#state').text('Editing').css('color', 'red');
    } else if (status == READ_STATE) {
        $('#state').text('Reading').css('color', 'blue');
    } else {
        $('#state').text('New').css('color', 'green');
    }

}

function createNew() {
    state(NEW_STATE);
    clean_validation();
    $('form#save').trigger('reset').change();
    $('.file-upload').val('');
    $('#row-id').val('');
    $('input.kkk-form, select.kkk-form, textarea.kkk-form').change();
    $('.password').attr('placeholder', 'enter a strong password');
    $('#profile-photo').attr('src', $('#default-image').data('default-image'));
    $('.password-require').text(' *');
    $('#item-header').nextUntil('.item-duplicate-this').remove();

    if(KKK.pathname	== '/purchase-orders' || KKK.pathname == '/issuance') {
        $('form#save-goods').trigger('reset').change();
        $('.kkk-form').prop('disabled', false);
        $('#to-company').prop('disabled', true);
        $('#po-goods-received').addClass('hide');
        $('#po-upload-modal-btn').addClass('hide');
        $('#po-approve-modal-btn').addClass('hide');
        $('#gallery-shit').html('');
        $('#grand-total').text(0);
        optExists();
    }
}

function read(id, url) {
    clean_validation();
    $('.password').attr('placeholder', '(leave blank for unchanged)');
    $('.password-require').text('');
    axios.post(url, {
            id: id
        })
        .then((response) => {
            if (response.data.result) {
                $.each(response.data.result, (k, v) => {
                    if(k == 'image') {
                        $('#profile-photo').attr('src', response.data.cdn + v);
                    } else {
                        $('input.kkk-form[name=' + k + ']').val(v).change();
                        $('select.kkk-form[name=' + k + ']').val(v).change();
                        $('textarea.kkk-form[name=' + k + ']').val(v).change();

                        if(k == 'user_type_id') {
                            v == 3 ? $('#tin-required').removeClass('hide') : $('#tin-required').addClass('hide');
                        }
                    }
                });

                if( /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ) {
                    $('html, body').animate({
                        scrollTop: $('.details-section').offset().top
                    }, 500);
                }

                $('#row-id').val(response.data.result.id);
                state(EDIT_STATE);
            } else {
                refresh('', response.data.search_url, true);
            }
        })
        // .catch((error) => {
        //     toast('error', 'Ooops! Something went wrong.', 'Error');
        // });
}

function refresh(keyword, url, clear = true) {
    $('#refresh-btn').children('i').addClass('fa-spin');
    if (clear) {
        $('#search-box').val('');
    }

    axios.post(url, {
            keyword: keyword,
            category_id: $('#category_id').val(),
            user_id: $('#user_id').val(),
            created_at: $('#created_at').val(),
            unit_id: $('#unit_id').val(),
            status: $('#status').val(),
            product_id: $('#product_id').val(),
            transaction_type: $('#transaction_type').val(),
            low_stocks: $('#low_stocks').val(),
            type: $('#type').val(),
            from_date: $('#from_date').val(),
            to_date: $('#to_date').val(),
        })
        .then((response) => {
            $('.pagination-section').html(response.data);
            $('#refresh-btn').children('i').removeClass('fa-spin');
        });
}

function soft_delete(id, url) {
    axios.post(url, {
            id: id
        })
        .then((response) => {
            if (response.data.code) {
                $('#modal-danger').modal('hide');
                toast('success', response.data.toast_message, 'Success');
            } else {
                toast('error', response.data.toast_message, 'Error');
            }
            refresh('', response.data.search_url, true);
            spinner(TURN_OFF, '.spinner');
        });
}

function merong(target, pattern){
    var value = 0;
    pattern.forEach(function(word) {
        value = value + target.includes(word);
    });
    return (value === 1)
}

$('#search-box').keyup(function (e) {
    e.preventDefault();
    var search_url = $('#search-url').data('url');
    var search_value = $('#search-box').val();
    var clear = false;
    if (e.keyCode == 13) {
        refresh(search_value, search_url, clear);
    }
});

$('#search-btn').click(function (e) {
    e.preventDefault();
    var search_url = $('#search-url').data('url');
    var search_value = $('#search-box').val();
    var clear = false;
    refresh(search_value, search_url, clear);
});

$(document).on('click', '.delete', function () {
    var delete_id = $(this).data('delete-id');
    var delete_name = $(this).data('delete-name');
    var delete_url = $(this).data('delete-url');
    $('#delete-name').text(delete_name);
    $('#delete-this').attr('onclick', 'soft_delete(' + delete_id + ', ' + '"' + delete_url + '"' + ');');
    $('#modal-danger').modal('show');
});

var submit_btn = $('button[type="submit"]');
$('#save').on('submit', (e) => {
    e.preventDefault();

    spinner(TURN_ON, submit_btn.find('i:hidden:first'));

    var form_data = new FormData($('form#save')[0]);
    clean_validation();

    axios.post($('form#save').attr('action'), form_data)
        .then((response) => {
            
            if(KKK.pathname	== '/purchase-orders' || KKK.pathname	== '/issuance') {
                if(response.data.code == 1) {
                    $('#item-header').nextUntil('.item-duplicate-this').remove();
                    createNew();
                }
            } else {
                createNew();
            }

            $('.file-upload').val('');
            state(NEW_STATE);
            refresh('', response.data.search_url, true);
            toast(response.data.toast_type, response.data.toast_message, response.data.toast_title);
        })
        .catch((error) => {
            console.log(error);
            const errors = error.response.data.errors;
            $.each(errors, (k, v) => {

                if(KKK.pathname	== '/purchase-orders' || KKK.pathname	== '/issuance') {
                    if(merong(k, ['quantity', 'product_id', 'unit_reference_id'])) {
                        var field_split = k.split('.');
                        $("select.kkk-form[name^='" + field_split[0] + "']:eq('" + field_split[1] + "'), input.kkk-form[name^='" + field_split[0] + "']:eq('" + field_split[1] + "')").parent().addClass('has-error');
                    }
                }

                $("input.kkk-form[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
                $("select.kkk-form[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
                $("textarea.kkk-form[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
            });
            $('.has-error')[0].scrollIntoView();
        })
        .then(() => {
            spinner(TURN_OFF, '.spinner');
        });
});

$('button[type="button"]').click(function (event) {
    spinner(TURN_ON, $(this).find('i:hidden:first'));
});

//modal expense report
$('#report-type').change(function(){
    if($(this).val() == 1){
        $('#generate_report').attr('action', $(this).data('expense'));
        $('.report-company').show();
        $('.report-company').find('select').prop('required',true);
    }
    else if($(this).val() == 2){
        $('#generate_report').attr('action', $(this).data('expense'));
        $('.report-company').hide();
        $('.report-company').find('select').removeAttr('required');;
    }
    else if($(this).val() == 3){
        $('#generate_report').attr('action', $(this).data('inventory'));
        $('.report-company').show();
        $('.report-company').find('select').removeAttr('required');;
    }
    else if($(this).val() == 4){
        $('#generate_report').attr('action', $(this).data('inventory'));
        $('.report-company').hide();
        $('.report-company').find('select').removeAttr('required');;
    }
});